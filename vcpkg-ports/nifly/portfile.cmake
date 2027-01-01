vcpkg_check_linkage(ONLY_STATIC_LIBRARY)

vcpkg_from_github(
    OUT_SOURCE_PATH SOURCE_PATH
    REPO ousnius/nifly
    REF c90c8e9c83715c538c41822271b49f9ae5eb0702
    SHA512 5ae27a2e821d0ae6454bd20cd0ee1aa07cb14176b2203a7acc2d0f6e4b02928647a249970aeacb2bf25dd877c9b983f3090c14ab26761b7021c3bc065cb53b84
    HEAD_REF main
)

vcpkg_cmake_configure(
    SOURCE_PATH "${SOURCE_PATH}"
    OPTIONS
        -DBUILD_TESTING=OFF
)
vcpkg_cmake_install()

file(REMOVE_RECURSE
    "${CURRENT_PACKAGES_DIR}/debug/include"
    "${CURRENT_PACKAGES_DIR}/debug/share"
    "${CURRENT_PACKAGES_DIR}/cmake"
)

file(WRITE "${CURRENT_PACKAGES_DIR}/share/${PORT}/niflyConfig.cmake"
    "include(\"\${CMAKE_CURRENT_LIST_DIR}/nifly-targets.cmake\")\n")

file(WRITE "${CURRENT_PACKAGES_DIR}/share/${PORT}/nifly-targets.cmake" [=[
get_filename_component(PACKAGE_PREFIX_DIR "${CMAKE_CURRENT_LIST_DIR}/../.." ABSOLUTE)

if(NOT TARGET nifly)
    add_library(nifly STATIC IMPORTED)
    set_target_properties(nifly PROPERTIES
        IMPORTED_CONFIGURATIONS RELEASE
        IMPORTED_LOCATION_RELEASE "${PACKAGE_PREFIX_DIR}/lib/${CMAKE_STATIC_LIBRARY_PREFIX}nifly${CMAKE_STATIC_LIBRARY_SUFFIX}"
        INTERFACE_INCLUDE_DIRECTORIES "${PACKAGE_PREFIX_DIR}/include/nifly;${PACKAGE_PREFIX_DIR}/include"
        INTERFACE_COMPILE_FEATURES "cxx_std_17"
    )
endif()
]=])

vcpkg_install_copyright(FILE_LIST "${SOURCE_PATH}/LICENSE")